import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  create(@CurrentUser() user: { userId: number }, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user.userId, dto.title, dto.done);
  }

  @Get()
  list(
    @CurrentUser() user: { userId: number },
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.tasks.findAll(user.userId, Number(page || 1), Number(limit || 10));
  }

  @Patch(':id')
  update(
    @CurrentUser() user: { userId: number },
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasks.update(user.userId, Number(id), dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { userId: number }, @Param('id') id: string) {
    return this.tasks.remove(user.userId, Number(id));
  }
}